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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · **🇵🇱 Polski** · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

Witamy w **Philomena Multi-Booru**! Połącz Derpibooru i inne serwisy oparte na Philomena w jednej galerii, którą możesz dostosować. Przeszukuj wiele serwisów, śledź ulubionych artystów i oglądaj prace w wysokiej jakości bez przełączania kart.

## Dokumentacja dla agentów

W poznaniu kodu pomoże [AGENTS.md](../AGENTS.md). Przegląd projektu zacznij od indeksu [llms.txt](../public/llms.txt) i przewodnika [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Główne funkcje

- Połącz kilka serwisów booru i przełączaj się między nimi.
- Wyszukuj obrazy na wielu stronach. Lokalna pamięć podręczna zachowuje podział na strony.
- W odtwarzaczu Vidstack możesz ustawić automatyczne odtwarzanie, zapętlenie i start bez dźwięku.
- Zmień kolory, style tekstu i symbole interakcji w edytorze motywów.
- Jeśli chcesz, otwieraj obrazy, czytaj komentarze i przeglądaj profile w aplikacji.

## 🚧 Ograniczenia API Philomena

Aplikacja korzysta wyłącznie z publicznego API Philomena. Mogę wdrażać tylko obsługiwane funkcje i postaram się dodawać nowe wraz z rozwojem API.

## 🔒 Prywatność i bezpieczeństwo przede wszystkim

Zapytania trafiają bezpośrednio do wybranych serwisów. Adresy URL mogą zawierać wyszukiwane frazy i klucze API. Obrazy i filmy mogą pochodzić z zewnętrznych serwerów. Ukryj dane dostępowe przed udostępnieniem dzienników lub zrzutów ekranu.

- Przeglądarka zapisuje historię wyszukiwania i preferencje w IndexedDB (JsStore) i localStorage. Pamięć podręczną obrazów (domyślnie Service Worker) skonfigurujesz w **Ustawienia → Aplikacja i pamięć**. Domyślne limity to 150 obrazów i 32 MiB. [Pamięć i prywatność](../public/project.md#storage-and-privacy)
- **[Biblioteka offline · OPFS](../public/project.md#offline-library-opfs)** — Zapisuj oryginały przy dodawaniu do lokalnych ulubionych · Zapisz offline · Zapisuj przy otwieraniu (wymaga trwałej pamięci) · 100 MB / Bez limitu aplikacji.
- Klucze są przechowywane w przeglądarce i odpowiadasz za ich bezpieczeństwo. Chroń przeglądarkę i urządzenie. Nigdy nie udostępniaj wyeksportowanych danych zawierających klucze.

## 🚀 Pierwsze kroki

1. Sklonuj repozytorium i przejdź do jego katalogu.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Zainstaluj zależności.

```bash
yarn
```

3. Uruchom serwer deweloperski z automatycznym przeładowaniem.

```bash
yarn dev
```

4. Zbuduj zoptymalizowaną wersję produkcyjną w `dist/`.

```bash
yarn build
```

### 🌐 Wdrożenie

Opublikuj zawartość `dist/` w katalogu głównym witryny przez HTTPS. Po aktywacji service worker `dist/sw.js` obsługuje trasy aplikacji. Skonfiguruj serwer tak, by zwracał `index.html` przy bezpośrednim otwieraniu tych tras. Kompilacja zawiera `404.html` dla GitHub Pages.

### Łączenie z serwisem

W sekcji **Ustawienia → Konta** wpisz adres zaufanego serwisu booru. Pozostaw puste pole klucza API, aby korzystać anonimowo, lub wpisz klucz wydany przez serwis. Wybierz **Zapisz konto**. Zmień język w sekcji **Ustawienia → Aplikacja i pamięć → Język**.

## 🛠️ Technologie

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (nakładka na IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Jak pomóc

Zaproponuj własne ilustracje w miejsce obrazów wygenerowanych przez AI.

## 🦄 Do zespołu Philomena

Możecie kopiować, dostosowywać i włączać dowolną część projektu do oficjalnej wersji Philomena. Podanie autorstwa jest opcjonalne i sprawi mi wielką radość!

---

Miłego przeglądania! Zgłaszaj problemy i proponuj funkcje obsługiwane przez API na GitHubie. [Utwórz zgłoszenie](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 Pierwotny README napisał [Gemini](https://gemini.google.com), asystent AI Google, na podstawie struktury projektu i opisów autora. Poprawki i sugestie są mile widziane!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Z odrobiną miłości! 🍮

</div>
