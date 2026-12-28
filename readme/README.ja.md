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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · **🇯🇵 日本語** · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

**Philomena Multi-Booru** へようこそ！Derpibooru や Philomena ベースの複数のサイトを、好みに合わせて調整できるギャラリーにまとめます。タブを切り替えずに、サイトを横断して検索し、お気に入りの作者を追いかけ、高画質の作品を楽しめます。

## エージェント向け資料

コードの構成は [AGENTS.md](../AGENTS.md) を参照してください。プロジェクトを調べる際は、索引 [llms.txt](../public/llms.txt) と製品ガイド [project.md](../public/project.md) から始めてください。 Vite → `/llms.txt` · `/project.md`

## ✨ 主な機能

- 複数の Booru を接続して切り替えられます。
- 複数のサイトを一度に検索できます。ローカルキャッシュが検索結果のページ分けを保持します。
- Vidstack プレーヤーで自動再生、ループ、ミュート開始を設定できます。
- テーマエディターで配色、文字のスタイル、操作アイコンを変更できます。
- 必要に応じてアプリ内で画像、コメント、プロフィールを閲覧できます。

## 🚧 Philomena API の制限

アプリは Philomena の公開 API に依存しています。対応する機能のみ利用でき、API の進化に合わせて追加に努めます。

## 🔒 プライバシーと安全を最優先

検索リクエストは選択したサイトに直接送られます。URL に検索語や API キーが含まれる場合があります。画像や動画は外部サーバーからも読み込まれます。ログやスクリーンショットを共有する前に認証情報を隠してください。

- ブラウザーは検索履歴と設定を IndexedDB (JsStore) と localStorage に保存します。画像キャッシュ（既定は Service Worker）は **設定 → アプリとストレージ** で調整できます。既定の上限は画像 150 枚と 32 MiB です。 [ストレージとプライバシー](../public/project.md#storage-and-privacy)
- **[オフラインライブラリ · OPFS](../public/project.md#offline-library-opfs)** — ローカルのお気に入りに追加するときに元ファイルを保存 · オフライン保存 · 開いた原本を自動保存（永続ストレージが必要） · 100 MB / アプリの上限なし.
- ブラウザー内のキーはご自身で管理してください。ブラウザーと端末を保護し、キーを含むエクスポートデータは決して共有しないでください。

## 🚀 使い始める

1. リポジトリをクローンしてディレクトリに移動します。

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. 依存パッケージをインストールします。

```bash
yarn
```

3. ホットリロード対応の開発サーバーを起動します。

```bash
yarn dev
```

4. 最適化した本番用ファイルを `dist/` に生成します。

```bash
yarn build
```

### 🌐 デプロイ

`dist/` の内容を HTTPS でサイトのルートに公開します。Service Worker の `dist/sw.js` が有効になるとアプリのルートを処理します。各ルートへの直接アクセス時に `index.html` を返すようサーバーを設定してください。ビルドには GitHub Pages 用の `404.html` が含まれます。

### Booru を接続する

**設定 → アカウント** に信頼できるサイトの URL を入力します。匿名で利用する場合は API キーを空欄にするか、アカウントを使う場合はサイト発行のキーを入力し、**アカウントを保存** を選択します。 表示言語は **設定 → アプリとストレージ → 言語** で変更できます。

## 🛠️ 使用技術

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (IndexedDB のラッパー)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### 貢献するには

プロジェクト内の AI 生成画像に代わるオリジナルのイラストを募集しています。

## 🦄 Philomena チームの皆様へ

本プロジェクトのどの部分も自由に複製、改変し、Philomena 公式版に組み込んでいただけます。クレジット表記は任意ですが、記載していただけるととてもうれしいです！

---

ギャラリーをお楽しみください！不具合や API で実現可能な機能のご要望は GitHub までお寄せください。 [Issue を作成する](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 元の README は、プロジェクトの構成と作者の説明に基づいて Google の AI アシスタント [Gemini](https://gemini.google.com) が執筆しました。訂正や改善のご提案を歓迎します！

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

小さな愛を込めて！ 🍮

</div>
