---
title: "모노스페이스 폰트의 새로운 선택지, OpenMono"
tags: [dev-digest, insight]
type: study
tech:
  - frontend
level: ""
created: 2026-12-03
aliases: []
---

> [!info] 원문
> [OpenMono: The open-source mono font](https://openmono.com/) · Hacker News (Top)

## 핵심 개념

> [!abstract]
> OpenCode를 만드는 Anomaly 팀이 Iosevka를 베이스로 커스텀 빌드한 오픈소스 모노스페이스 폰트 OpenMono를 공개했습니다. 9가지 굵기, 5가지 너비로 총 90개 스타일을 제공하며 55개 코드 리거처와 터미널 전용 OpenMono Nerd, 변형 디자인 OpenMono Kinky를 함께 지원합니다. SIL OFL 1.1 라이선스로 상업적 이용까지 무료이며, 변수 폰트 없이 모든 스타일이 TTF/WOFF2로 바로 제공됩니다.

## 아티클

# 모노스페이스 폰트의 새로운 선택지, OpenMono

터미널과 에디터, 코드 블록까지 모노스페이스 폰트는 개발자가 하루 종일 들여다보는 타이포그래피입니다. JetBrains Mono, Fira Code, Iosevka 등 이미 좋은 오픈소스 모노 폰트들이 많이 있는데, 여기에 새로운 선택지가 하나 더 등장했습니다. 터미널 기반 코딩 에이전트 OpenCode를 만드는 Anomaly 팀이 공개한 **OpenMono**입니다. 이 글에서는 OpenMono가 어떤 폰트이고, 기존 Iosevka와 어떻게 다른지, 실제로 어떻게 설치하고 쓰는지 정리해봤습니다.

## OpenMono는 무엇인가

OpenMono는 터미널, 에디터, 앱, 웹, 그래픽 등 모노스페이스 서체가 필요한 모든 곳에서 쓸 수 있도록 만든 100% 무료 오픈소스 폰트입니다. OpenCode를 만든 Anomaly 팀이 자신들의 코딩 에이전트 제품에 쓰기 위해 제작했고, 라이선스는 SIL Open Font License 1.1이라 개인, 오픈소스, 상업 프로젝트 어디에서든 자유롭게 쓸 수 있습니다. 번들링하거나 수정하는 것도 가능하며, 유일하게 금지된 것은 폰트 파일 자체를 단독으로 재판매하는 행위뿐입니다.

여기서 중요한 포인트는 OpenMono가 완전히 새로 그린 서체가 아니라는 점입니다. **Iosevka를 베이스로 한 커스텀 빌드**로, 글자 모양 자체는 Iosevka의 것을 그대로 가져왔습니다. 대신 Iosevka가 제공하는 수많은 선택지(글자 형태, 간격, 번들 구성) 중에서 하나의 일관된 스타일을 고정해서 내놓은 결과물입니다. Iosevka의 자유로운 커스터마이징이 마음에 든다면 Iosevka를 그대로 쓰는 게 맞고, OpenMono는 그 중 하나의 "의견이 담긴(opinionated)" 구성을 미리 완성해둔 버전이라고 보면 됩니다.

## 스펙: 9가지 굵기, 5가지 너비, 90개 스타일

OpenMono의 규모는 다음과 같습니다.

- **스타일**: 90개
- **굵기(weight)**: 9단계 (Thin 100 ~ Black 900)
- **너비(width)**: 5단계 (Normal, SemiCondensed, Condensed, ExtraCondensed, UltraCondensed)
- **리거처(ligature)**: 55개
- **대체 문자(alternate)**: 4개
- **문자 수**: 3,527자, 6개 스크립트 지원

9개 굵기는 블렌딩이 아니라 각각 독립적으로 그려졌습니다. Thin(100)부터 ExtraLight(200), Light(300), Regular(400), Medium(500), SemiBold(600), Bold(700), ExtraBold(800), Black(900)까지 단계별로 존재합니다.

너비는 셀(cell) 폭이 600유닛에서 450유닛까지 좁아지는 5단계로 구성됩니다. Iosevka의 기본 셀 폭이 500유닛인 데 비해, OpenMono의 Normal 너비는 600유닛으로 더 넓게 잡혀 있습니다. 캡 높이(cap height)는 690, x-높이는 520, 이탤릭 기울기는 11.8°입니다.

변수 폰트(variable font)는 제공하지 않습니다. 90개 스타일이 각각 별도 파일로 독립적으로 그려졌기 때문인데요, 웹에서 쓸 때는 필요한 파일만 골라서 `@font-face` 규칙을 하나씩 추가하는 방식으로 로드해야 합니다.

## Iosevka와 무엇이 다른가

OpenMono가 Iosevka에서 구체적으로 고정하고 바꾼 부분은 다음과 같습니다.

**글자 형태(Shapes)**: Iosevka는 대부분의 문자에 대해 여러 형태를 제공하는데, OpenMono는 이 중 92개 선택지를 고정해서 하나의 일관된 모습으로 만들었습니다. 예를 들어 점이 있는 0, 세리프가 있는 i와 l, 평평한 후크(hook)를 가진 f 등이 기본값으로 정해져 있습니다.

**비례(Proportions)**: 앞서 언급한 대로 셀 폭이 Iosevka 기본값(500유닛)보다 넓은 600유닛입니다.

**리거처(Ligatures)**: Iosevka의 리거처 세트 대신 OpenMono만의 55개 리거처를 새로 구성했습니다. 각 리거처는 타이핑한 문자의 셀을 유지하고, `===`는 엄격하게 세 줄로 표현되며, `<<`나 `>>` 같은 시프트 연산자는 특수 모양 없이 그대로 표시됩니다.

**대체 문자(Alternates)**: Iosevka가 제공하는 다수의 문자 변형과 스타일 세트 대신, OpenMono는 `cv01`~`cv04`라는 4개의 선택적 대체 문자만 제공합니다. 구체적으로는 0100(사선이 있는 0), cv02 aa(단층 a), cv03 ff(꼬리가 있는 f), cv04 gg(이중층 g)입니다.

**악센트와 점**: 베트남어처럼 악센트가 두 개 붙는 문자는 두 마크가 모두 잘 들어가도록 다시 그려졌습니다. 무거운 굵기에서는 악센트를 더 가볍게, 가벼운 굵기에서는 점을 더 무겁게 조정해 작은 크기에서도 선명하게 보이도록 했습니다.

**파일 구성**: 90개 스타일 전체가 TTF, WOFF2 형식으로 바로 쓸 수 있게 준비되어 있습니다. Iosevka에서 동일한 결과를 얻으려면 직접 빌드 플랜을 작성하고 빌드해야 하는 것과 대비됩니다.

## 패밀리 구성: Nerd와 Kinky

OpenMono는 기본 패밀리 외에 두 가지 변형을 함께 제공합니다.

**OpenMono Nerd**는 터미널 전용 버전입니다. 16개의 Nerd Fonts 아이콘 세트에서 가져온 10,876개의 아이콘을 포함하며, 프롬프트나 상태 바에서 흔히 쓰는 모든 문자가 한 셀 너비로 통일되어 있습니다. 4개 스타일로 제공됩니다.

**OpenMono Kinky**는 OpenMono에 "약간의 비틀림(kink)"을 준 버전으로, 곡선과 꼬리, 루프가 들어간 디자인입니다. 00, Q, a, f, g, i, l, k, q, x, y 등 11개 글자가 기본값으로 대체 형태를 사용합니다. 90개 스타일, 셀 크기, 리거처 구성은 OpenMono와 동일하며, OpenMono와 나란히 설치해서 쓸 수 있습니다.

## 설치 및 사용법

### macOS

`ttf` 폴더를 열고 전체 파일을 선택해 Font Book에서 열거나, 터미널에서 다음 명령으로 설치합니다.

```
cp ttf/*.ttf ~/Library/Fonts/
```

### Windows

`ttf` 폴더에서 파일을 전체 선택한 뒤 우클릭하여 Install(또는 모든 사용자를 위해 설치)을 선택합니다.

### Linux

폰트 폴더에 파일을 복사하고 캐시를 갱신합니다.

```
mkdir -p ~/.local/share/fonts/OpenMono
cp ttf/*.ttf ~/.local/share/fonts/OpenMono/
fc-cache -f
```

### 웹

필요한 `woff2` 파일을 사이트에 복사한 뒤, 굵기·너비·스타일별로 `@font-face` 규칙을 하나씩 추가합니다.

```css
@font-face {
  font-family: "OpenMono";
  src: url("/fonts/OpenMono-Regular.woff2") format("woff2");
  font-weight: 400;
  font-stretch: 100%;
  font-style: normal;
  font-display: swap;
}
```

### 에디터(VS Code)

VS Code에서는 리거처가 기본 꺼져 있으므로 `settings.json`에서 직접 켜줘야 합니다.

```json
{
  "editor.fontFamily": "OpenMono",
  "editor.fontLigatures": true
}
```

### 터미널

터미널에서는 OpenMono Nerd를 사용하는 것이 권장됩니다. 모든 문자가 한 셀 너비이고 프롬프트·상태 바용 아이콘이 포함되어 있기 때문입니다. Ghostty 기준 설정은 다음과 같습니다.

```
font-family = OpenMono Nerd
```

## 자주 묻는 질문 중 실무에 도움되는 것들

**리거처를 끄려면?** 55개 리거처는 `calt` 기능으로 기본 켜져 있습니다. CSS에서는 `font-feature-settings: "calt" 0`으로 끌 수 있습니다.

**좁은 너비를 쓰려면?** 에디터나 터미널에서는 패밀리 이름에 너비를 포함해 `OpenMono Condensed`처럼 지정합니다. 웹에서는 `font-stretch` 값으로 조절하는데, Normal은 100%, SemiCondensed는 87.5%, Condensed는 75%, ExtraCondensed는 62.5%, UltraCondensed는 50%입니다.

**누가 쓰고 있나?** OpenCode는 데스크톱·모바일 앱, 웹사이트, 문서, 콘솔에 OpenMono를 적용했고 터미널 앱에는 OpenMono Nerd를 권장하고 있습니다. OpenTUI 역시 자사 사이트에 OpenMono를 사용 중입니다.

## 정리

OpenMono는 Iosevka라는 탄탄한 베이스 위에, 수많은 선택지를 하나의 일관된 스타일로 미리 정리해 내놓은 "완성형 모노스페이스 폰트"입니다. 직접 Iosevka 빌드 플랜을 작성하지 않고도 90개 스타일을 TTF/WOFF2로 바로 받아 쓸 수 있다는 점이 가장 실용적인 차이점입니다.

실무 적용 관점에서 챙겨볼 포인트는 다음과 같습니다.

- 에디터용으로는 OpenMono, 터미널용으로는 아이콘과 고정폭 문자가 포함된 OpenMono Nerd를 구분해서 쓰는 것이 권장됩니다.
- 웹에 적용할 때는 변수 폰트가 없으므로 필요한 굵기·너비 조합만 골라 `@font-face`로 개별 로드해야 페이지 용량을 아낄 수 있습니다.
- VS Code 등 일부 에디터는 리거처가 기본 비활성화되어 있으니 `editor.fontLigatures` 같은 설정을 직접 켜야 `===`, `=>`, `!=` 같은 코드 리거처를 확인할 수 있습니다.
- SIL OFL 1.1 라이선스이므로 상업 프로젝트에 번들링해도 무방하지만, 폰트 파일 자체의 단독 판매는 금지되어 있다는 점만 유의하면 됩니다.

## 참고 자료

- [원문 링크](https://openmono.com/)
- via Hacker News (Top)
- engagement: 328

## 관련 노트

- [[2026-12-03|2026-12-03 Dev Digest]]
