<div align="center">
<img src="../img/logo/original/transparent.png" height="300" alt="Philomena Multi-Booru" />
<p>
    <a href="https://www.patreon.com/JasminDreasond"><img src="https://img.shields.io/badge/donate-patreon-F96854.svg?logo=patreon" alt="Patreon" /></a>
    <a href="https://ko-fi.com/jasmindreasond"><img src="https://img.shields.io/badge/donate-ko%20fi-29ABE0.svg?logo=ko-fi" alt="Ko-Fi" /></a>
    <a href="https://chain.so/address/BTC/bc1qnk7upe44xrsll2tjhy5msg32zpnqxvyysyje2g"><img src="https://img.shields.io/badge/donate-bitcoin-F7931A.svg?logo=bitcoin" alt="Bitcoin" /></a>
    <a href="https://chain.so/address/LTC/ltc1qchk520v4u8334n5dntmgeja55gc5g5rrkgpd4f"><img src="https://img.shields.io/badge/donate-litecoin-345D9D.svg?logo=litecoin" alt="Litecoin" /></a>
</p>
</div>

# Philomena Multi-Booru 🦄

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · **🇰🇷 한국어** · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

**Philomena Multi-Booru**에 오신 것을 환영합니다! Derpibooru와 여러 Philomena 기반 사이트를 취향에 맞게 꾸밀 수 있는 갤러리 하나에 모으세요. 탭을 바꾸지 않고 여러 사이트를 검색하고 좋아하는 작가를 팔로우하며 고화질 작품을 감상할 수 있습니다.

## 에이전트용 문서

코드 구조는 [AGENTS.md](../AGENTS.md) 문서를 참고하세요. 프로젝트를 조사할 때는 색인 [llms.txt](../public/llms.txt) 및 제품 안내서 [project.md](../public/project.md) 문서부터 읽으세요. Vite → `/llms.txt` · `/project.md`

## ✨ 주요 기능

- 여러 Booru를 연결하고 전환할 수 있습니다.
- 여러 사이트에서 동시에 이미지를 검색합니다. 로컬 캐시가 검색 결과의 페이지 구성을 유지합니다.
- Vidstack 플레이어에서 자동 재생, 반복 재생, 음소거 시작을 설정할 수 있습니다.
- 테마 편집기에서 색상, 텍스트 스타일, 상호작용 기호를 바꿀 수 있습니다.
- 원한다면 앱 안에서 이미지를 열고 댓글과 사용자 프로필을 확인할 수 있습니다.

## 🚧 Philomena API 제한

앱은 Philomena 공개 API에 의존합니다. 지원되는 기능만 구현할 수 있으며 API가 발전함에 따라 새 기능을 추가하도록 노력하겠습니다.

## 🔒 개인정보와 보안 우선

검색 요청은 선택한 사이트로 직접 전송됩니다. 요청 URL에는 검색어와 API 키가 포함될 수 있습니다. 이미지와 동영상은 외부 서버에서 불러올 수 있습니다. 로그나 화면을 공유하기 전에 인증 정보를 가리세요.

- 브라우저는 검색 기록과 설정을 IndexedDB(JsStore)와 localStorage에 저장합니다. **설정 → 앱 및 저장소** 메뉴에서 이미지 캐시(기본값은 Service Worker)를 조정하세요. 기본 한도는 이미지 150개와 32 MiB입니다. [저장소 및 개인정보](../public/project.md#storage-and-privacy)
- **[오프라인 보관함 · OPFS](../public/project.md#offline-library-opfs)** — 로컬 즐겨찾기에 추가할 때 원본 저장 · 오프라인 저장 · 열 때 원본 자동 저장 (영구 저장소 필요) · 100 MB / 앱 제한 없음.
- 브라우저에 저장된 키의 보안은 사용자 책임입니다. 브라우저와 기기를 안전하게 보호하고 키가 포함된 내보내기 데이터를 공유하지 마세요.

## 🚀 시작하기

1. 저장소를 복제하고 해당 디렉터리로 이동합니다.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. 의존성을 설치합니다.

```bash
yarn
```

3. 자동 새로고침을 지원하는 개발 서버를 시작합니다.

```bash
yarn dev
```

4. 최적화된 배포용 파일을 `dist/`에 생성합니다.

```bash
yarn build
```

### 🌐 배포

`dist/`의 내용을 HTTPS로 사이트 루트에 배포하세요. 서비스 워커 `dist/sw.js`는 활성화되면 앱 경로를 처리합니다. 앱 경로에 직접 접속할 때 `index.html`을 반환하도록 서버를 설정하세요. 빌드에는 GitHub Pages용 `404.html`이 포함됩니다.

### Booru 연결

**설정 → 계정** 메뉴에서 신뢰하는 사이트의 URL을 입력하세요. 익명으로 이용하려면 API 키를 비워 두세요. 계정을 이용하려면 사이트에서 발급한 키를 입력하세요. **계정 저장** 버튼을 누르세요. **설정 → 앱 및 저장소 → 언어** 메뉴에서 언어를 바꿀 수 있습니다.

## 🛠️ 사용 기술

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (IndexedDB 래퍼)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### 기여 방법

프로젝트에서 AI로 생성한 이미지를 대체할 창작 일러스트를 보내 주세요.

## 🦄 Philomena 팀에 드리는 글

이 프로젝트의 어떤 부분이든 자유롭게 복사하거나 수정해 Philomena 공식 버전에 포함할 수 있습니다. 출처 표기는 선택 사항이며 표기해 주시면 정말 기쁘겠습니다!

---

즐겁게 감상하세요! 오류나 API에서 지원하는 기능에 대한 제안은 GitHub로 보내 주세요. [이슈 등록](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 원본 README는 프로젝트 구조와 작성자의 설명을 바탕으로 Google의 AI 도우미 [Gemini](https://gemini.google.com) 모델이 작성했습니다. 수정과 개선 제안을 환영합니다!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

작은 사랑을 담아! 🍮

</div>
