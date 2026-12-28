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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · **🇨🇳 简体中文** · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

欢迎使用 **Philomena Multi-Booru**！你可以在一个可自定义的图库中浏览 Derpibooru 和其他基于 Philomena 的图站。跨站搜索图片、关注喜爱的画师、欣赏高清作品，无需来回切换标签页。

## 智能体文档

请参阅 [AGENTS.md](../AGENTS.md) 了解代码结构。研究项目时，请先阅读索引 [llms.txt](../public/llms.txt) 和产品指南 [project.md](../public/project.md)。 Vite → `/llms.txt` · `/project.md`

## ✨ 主要功能

- 连接多个图站并在它们之间切换。
- 一次搜索多个图站，本地缓存保留分页结果。
- 使用 Vidstack 播放器设置自动播放、循环播放和静音启动。
- 在主题编辑器中调整颜色、文字样式和互动图标。
- 可选择在应用内打开图片、阅读评论和浏览用户资料。

## 🚧 Philomena API 限制

应用完全依赖 Philomena 的公共 API。只能实现 API 支持的功能。我会随着 API 的更新尽力添加新功能。

## 🔒 隐私与安全优先

搜索请求直接发送到选中的图站。请求网址可能包含搜索词和 API 密钥，图片和视频也可能来自外部服务器。分享日志或截图前请遮盖凭据。

- 浏览器通过 IndexedDB (JsStore) 和 localStorage 保存搜索记录与偏好设置。在 **设置 → 应用与存储** 中调整图片缓存（默认使用 Service Worker），默认上限为 150 张图片和 32 MiB。 [存储与隐私](../public/project.md#storage-and-privacy)
- **[离线图库 · OPFS](../public/project.md#offline-library-opfs)** — 添加到本地收藏时保存原文件 · 离线保存 · 打开时自动保存原图（需要持久存储） · 100 MB / 不限应用容量.
- API 密钥保存在浏览器本地，由你负责保护。请确保浏览器和设备安全，切勿分享含密钥的导出数据。

## 🚀 快速入门

1. 克隆仓库并进入项目目录。

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. 安装依赖。

```bash
yarn
```

3. 启动支持热重载的开发服务器。

```bash
yarn dev
```

4. 在 `dist/` 中生成优化的生产版本。

```bash
yarn build
```

### 🌐 部署

通过 HTTPS 将 `dist/` 的内容发布到网站根目录。Service Worker `dist/sw.js` 激活后会处理应用路由。请配置服务器，使直接访问应用路由时返回 `index.html`。构建产物包含供 GitHub Pages 使用的 `404.html`。

### 连接图站

在 **设置 → 账号** 中输入可信图站的网址。匿名访问时请将 API 密钥留空，也可以填写图站提供的密钥。选择 **保存账号**。 在 **设置 → 应用与存储 → 语言** 中切换界面语言。

## 🛠️ 技术栈

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (IndexedDB 封装库)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### 参与贡献

欢迎提供原创插画，替换项目中由 AI 生成的图片。

## 🦄 致 Philomena 团队

你们可以自由复制、改编本项目的任何部分，或将其整合到 Philomena 官方版本中。署名完全自愿，如果能得到署名，我会非常开心！

---

祝你浏览愉快！如遇问题或想建议 API 支持的新功能，请前往 GitHub。 [提交问题](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 原版 README 由 Google 的 AI 助手 [Gemini](https://gemini.google.com) 根据项目结构和作者提供的说明编写。欢迎纠错和提出改进建议！

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

用一点点爱制作！ 🍮

</div>
