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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · **🇩🇪 Deutsch** · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

Willkommen bei **Philomena Multi-Booru**! Vereine Derpibooru und andere Philomena-Websites in einer anpassbaren Galerie. Durchsuche mehrere Boorus, folge deinen Lieblingskünstlern und sieh dir hochauflösende Bilder an, ohne ständig die Tabs zu wechseln.

## Dokumentation für Agenten

Zur Orientierung im Code dient [AGENTS.md](../AGENTS.md). Beginne die Projektrecherche mit dem Index [llms.txt](../public/llms.txt) und dem Produkthandbuch [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Hauptfunktionen

- Verbinde mehrere Boorus und wechsle zwischen ihnen.
- Durchsuche mehrere Websites gleichzeitig. Der lokale Cache erhält die Seiteneinteilung.
- Im Vidstack-Player kannst du Autoplay, Wiederholung und einen stummen Start einstellen.
- Passe Farben, Textstile und Interaktionssymbole im Design-Editor an.
- Öffne Bilder, lies Kommentare und erkunde Profile auf Wunsch direkt in der App.

## 🚧 Grenzen der Philomena-API

Die App hängt vollständig von den öffentlichen Philomena-APIs ab. Ich kann nur unterstützte Funktionen einbauen und werde mich bemühen, neue Möglichkeiten der API zu nutzen.

## 🔒 Datenschutz und Sicherheit zuerst

Suchanfragen gehen direkt an die ausgewählten Boorus. Die URLs können Suchbegriffe und API-Schlüssel enthalten. Bilder und Videos können von externen Servern stammen. Schwärze Zugangsdaten, bevor du Protokolle oder Screenshots teilst.

- Der Browser speichert Suchdaten und Einstellungen in IndexedDB (JsStore) und localStorage. Den Bildcache (standardmäßig Service Worker) konfigurierst du unter **Einstellungen → App und Speicher**. Standardmäßig gelten 150 Bilder und 32 MiB als Obergrenzen. [Speicher und Datenschutz](../public/project.md#storage-and-privacy)
- **[Offline-Bibliothek · OPFS](../public/project.md#offline-library-opfs)** — Originale beim Hinzufügen zu lokalen Favoriten speichern · Offline speichern · Originale beim Öffnen speichern (dauerhafter Speicher erforderlich) · 100 MB / Kein App-Limit.
- Deine API-Schlüssel liegen im Browser. Du bist für ihre Sicherheit verantwortlich. Schütze Browser und Gerät und teile niemals exportierte Daten, die Schlüssel enthalten.

## 🚀 Erste Schritte

1. Klone das Repository und wechsle ins Projektverzeichnis.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Installiere die Abhängigkeiten.

```bash
yarn
```

3. Starte den Entwicklungsserver mit automatischem Neuladen.

```bash
yarn dev
```

4. Erstelle die optimierte Produktionsversion in `dist/`.

```bash
yarn build
```

### 🌐 Bereitstellung

Veröffentliche den Inhalt von `dist/` über HTTPS im Stammverzeichnis der Website. Der aktive Service Worker `dist/sw.js` verarbeitet die App-Routen. Richte den Server so ein, dass er bei direkten Aufrufen dieser Routen `index.html` ausliefert. Der Build enthält `404.html` für GitHub Pages.

### Ein Booru verbinden

Gib unter **Einstellungen → Konten** die URL eines vertrauenswürdigen Boorus ein. Lass den API-Schlüssel für anonymen Zugriff leer oder verwende einen Schlüssel der Website. Wähle **Konto speichern**. Die Sprache änderst du unter **Einstellungen → App und Speicher → Sprache**.

## 🛠️ Technologien

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (Schnittstelle für IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Mitwirken

Ersetze KI-generierte Bilder im Projekt durch eigene Illustrationen.

## 🦄 An das Philomena-Team

Ihr dürft beliebige Teile des Projekts kopieren, anpassen oder in die offizielle Philomena-Version übernehmen. Eine Namensnennung ist freiwillig und würde mich sehr freuen!

---

Viel Spaß beim Stöbern! Melde Probleme oder schlage von der API unterstützte Funktionen auf GitHub vor. [Issue erstellen](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 [Gemini](https://gemini.google.com), der KI-Assistent von Google, hat die ursprüngliche README anhand der Projektstruktur und der Angaben des Autors verfasst. Korrekturen und Vorschläge sind willkommen!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Mit ein bisschen Liebe gemacht! 🍮

</div>
