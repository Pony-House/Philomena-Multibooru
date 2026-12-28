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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · **🇹🇼 繁體中文** · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

歡迎使用 **Philomena Multi-Booru**！在可自訂的圖庫中瀏覽 Derpibooru 和其他採用 Philomena 的圖站。跨站搜尋圖片、追蹤喜愛的繪師、欣賞高畫質作品，無須來回切換分頁。

## AI 代理程式文件

請參閱 [AGENTS.md](../AGENTS.md) 瞭解程式碼架構。研究專案時，請先閱讀索引 [llms.txt](../public/llms.txt) 與產品指南 [project.md](../public/project.md)。 Vite → `/llms.txt` · `/project.md`

## ✨ 主要功能

- 連結多個圖站並在各站間切換。
- 一次搜尋多個圖站，透過本機快取保留分頁結果。
- 使用 Vidstack 播放器設定自動播放、循環播放與靜音啟動。
- 在佈景主題編輯器中調整色彩、文字樣式與互動圖示。
- 可選擇在應用程式內開啟圖片、閱讀留言與瀏覽使用者資料。

## 🚧 Philomena API 限制

應用完全依賴 Philomena 的公共 API。只能實現 API 支援的功能。我會隨著 API 的更新盡力新增新功能。

## 🔒 隱私與安全優先

搜尋要求直接傳送至選取的圖站。要求網址可能包含搜尋字詞和 API 金鑰，圖片和影片也可能來自外部伺服器。分享記錄或螢幕擷取畫面前，請遮蔽認證資訊。

- 瀏覽器透過 IndexedDB (JsStore) 和 localStorage 儲存搜尋紀錄與偏好設定。在 **設定 → 應用程式與儲存** 中調整圖片快取（預設使用 Service Worker），預設上限為 150 張圖片和 32 MiB。 [儲存與隱私權](../public/project.md#storage-and-privacy)
- **[離線圖庫 · OPFS](../public/project.md#offline-library-opfs)** — 加入本機收藏時儲存原始檔案 · 離線儲存 · 開啟時自動儲存原圖（需要永久儲存空間） · 100 MB / 不限制應用程式容量.
- API 金鑰儲存在瀏覽器本機，由你負責保護。請確保瀏覽器和設備安全，切勿分享含金鑰的匯出資料。

## 🚀 開始使用

1. 複製儲存庫並進入專案目錄。

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. 安裝相依套件。

```bash
yarn
```

3. 啟動支援熱重載的開發伺服器。

```bash
yarn dev
```

4. 在 `dist/` 中產生最佳化的正式版本。

```bash
yarn build
```

### 🌐 部署

透過 HTTPS 將 `dist/` 的內容發佈至網站根目錄。Service Worker `dist/sw.js` 啟用後會處理應用程式路由。請設定伺服器，讓直接開啟應用程式路由時回傳 `index.html`。建置結果包含供 GitHub Pages 使用的 `404.html`。

### 連結圖站

在 **設定 → 帳號** 中輸入可信任的圖站網址。匿名存取時請將 API 金鑰留白，也可以填入圖站提供的金鑰。選取 **儲存帳號**。 在 **設定 → 應用程式與儲存 → 語言** 中切換介面語言。

## 🛠️ 使用技術

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (IndexedDB 封裝程式庫)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### 參與貢獻

歡迎提供原創插畫，替換專案中由 AI 產生的圖片。

## 🦄 給 Philomena 團隊的話

你們可以自由複製、改編本專案的任何部分，或將其整合至 Philomena 官方版本。是否署名由你們決定，若能獲得署名，我會非常開心！

---

祝您瀏覽愉快！如遇問題或想建議 API 支援的新功能，請前往 GitHub。 [回報問題](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 原版 README 由 Google 的 AI 助理 [Gemini](https://gemini.google.com) 根據專案架構和作者提供的說明撰寫。歡迎指正及提供改善建議！

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

用一點點愛製作！ 🍮

</div>
