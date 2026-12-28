<div align="center">
<img src="./img/logo/original/transparent.png" height="300" alt="Philomena Multi-Booru" />
<p>
    <a href="https://www.patreon.com/JasminDreasond"><img src="https://img.shields.io/badge/donate-patreon-F96854.svg?logo=patreon" alt="Patreon" /></a>
    <a href="https://ko-fi.com/jasmindreasond"><img src="https://img.shields.io/badge/donate-ko%20fi-29ABE0.svg?logo=ko-fi" alt="Ko-Fi" /></a>
    <a href="https://chain.so/address/BTC/bc1qnk7upe44xrsll2tjhy5msg32zpnqxvyysyje2g"><img src="https://img.shields.io/badge/donate-bitcoin-F7931A.svg?logo=bitcoin" alt="Bitcoin" /></a>
    <a href="https://chain.so/address/LTC/ltc1qchk520v4u8334n5dntmgeja55gc5g5rrkgpd4f"><img src="https://img.shields.io/badge/donate-litecoin-345D9D.svg?logo=litecoin" alt="Litecoin" /></a>
</p>
</div>

# Philomena Multi-Booru 🦄

**🇺🇸 English (United States)** · [🇬🇧 English (United Kingdom)](readme/README.en-GB.md) · [🇧🇷 Português (Brasil)](readme/README.pt-BR.md) · [🇵🇹 Português (Portugal)](readme/README.pt-PT.md) · [🇷🇺 Русский](readme/README.ru.md) · [🇪🇸 Español](readme/README.es.md) · [🇮🇱 עברית](readme/README.he.md) · [🇺🇦 Українська](readme/README.uk.md) · [🇮🇹 Italiano](readme/README.it.md) · [🇫🇷 Français](readme/README.fr.md) · [🇸🇦 العربية](readme/README.ar.md) · [🇨🇳 简体中文](readme/README.zh.md) · [🇹🇼 繁體中文](readme/README.zh-TW.md) · [🇯🇵 日本語](readme/README.ja.md) · [🇰🇷 한국어](readme/README.ko.md) · [🇩🇪 Deutsch](readme/README.de.md) · [🇵🇱 Polski](readme/README.pl.md) · [🇹🇷 Türkçe](readme/README.tr.md) · [🇮🇩 Bahasa Indonesia](readme/README.id.md)

Welcome to **Philomena Multi-Booru**! This is an advanced and highly customizable gallery viewer built specifically to run multiple instances of Derpibooru (and other Philomena-based boorus) in a single, unified interface.

If you regularly browse different boorus and want a seamless way to aggregate your searches, manage your favorite artists, and view high-quality artwork without juggling multiple browser tabs, this project is for you!

## Documentation for agents

Use [AGENTS.md](AGENTS.md) to navigate the codebase. For project research, start with [llms.txt](public/llms.txt) and the [product guide](public/project.md). Vite publishes both at the site root as `/llms.txt` and `/project.md`.

## ✨ Key Features

* **Multi-Instance Support:** Connect and seamlessly switch between multiple Derpibooru-style instances.
* **Unified Searching & Pagination:** Browse through images from different boorus with a smart local cache system that keeps your pagination intact.
* **Rich Media Player:** Integrated with Vidstack for a smooth, customizable video playback experience (supports autoplay, loop, and mute settings).
* **Deep Customization:** A built-in theme editor allows you to change global colors, text styles, and interaction symbols to match your aesthetic perfectly.
* **Optional In-App Viewing:** Check out images, read comments, and explore user profiles without ever leaving the app.

## 🚧 Philomena API Limitations

This entire application is built around and strictly limited by the capabilities of the official **Philomena API**.

Because we rely entirely on the endpoints provided by the platform, not every native website feature can be brought into this app right now. However, the project is actively maintained! Whenever the Philomena API receives updates that open the door for new functionalities, they will be implemented here as soon as possible.

## 🔒 Privacy & Security First

Your preferences and accounts stay in your browser. Searches go directly to the boards you select. Request URLs can include search terms and API keys, and external hosts may serve images and videos. Redact credentials before sharing logs or screenshots.

* **Local Storage:** The app stores search records and preferences in IndexedDB (JsStore) and localStorage. Adjust the image cache (Service Worker by default) in **Settings → App & Storage**. It defaults to 150 images and 32 MiB. See [Storage and privacy](public/project.md#storage-and-privacy) for limits and browser behavior.
* **[Offline library · OPFS](public/project.md#offline-library-opfs)** — Save originals when adding to local favorites · Save offline · Save originals automatically when opened (requires persistent storage) · 100 MB / No app limit.
* **API Key Responsibility:** Because your API keys are saved directly within your browser's local environment, keeping them secure is entirely your responsibility. Treat your browser and device security with care, and never share your exported app data if it contains your keys.

## 🚀 Getting Started

1. Clone this repository and enter its directory.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Install the dependencies.

```bash
yarn
```

3. Start the development server with hot reload.

```bash
yarn dev
```

4. Build the production site.

```bash
yarn build
```

This command will create a `dist/` folder containing all the optimized website files.

### 🌐 Deployment Note

Deploy the contents of `dist/` at the site root over HTTPS. The service worker at `dist/sw.js` handles app routes once active. Configure the host to serve `index.html` for direct visits to app routes. The build includes `404.html` for GitHub Pages.

### Connect a board

Open **Settings → Accounts** and enter a trusted board URL. Leave the API key blank for anonymous access or enter a key from that board. Select **Save Account**. To change the interface language, go to **Settings → App & Storage → Language**.

## 🛠️ Built With

* [React](https://react.dev/)
* [JsStore](https://jsstore.net/) (IndexedDB wrapper)
* [Vidstack](https://vidstack.io/)
* [Bootstrap](https://getbootstrap.com/)

### Available tasks in the project

- Contribute original artwork to replace the AI-generated images in the project.

## 🦄 Note to the Philomena Team

You are completely free to copy, adapt, or implement any part of this project into the official Philomena version. Credits aren't required, but receiving them would honestly make me feel so grateful and happy.

---

Enjoy your unified browsing experience! If you run into any issues or have feature requests (that the API allows!), feel free to [open an issue](https://github.com/Pony-House/Philomena-Multibooru/issues).

> 🧠 **Note**: The original README was written by [Gemini](https://gemini.google.com), an AI assistant developed by Google, based on the project structure and descriptions provided by the repository author.
> If you find any inaccuracies or need improvements, feel free to contribute or open an issue!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="./img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Made with tiny love! 🍮
</div>
