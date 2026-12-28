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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · **🇹🇷 Türkçe** · [🇮🇩 Bahasa Indonesia](README.id.md)

**Philomena Multi-Booru** uygulamasına hoş geldiniz! Derpibooru ve diğer Philomena tabanlı siteleri özelleştirilebilir tek bir galeride birleştirin. Sekmeler arasında geçiş yapmadan birçok sitede arama yapın, sevdiğiniz sanatçıları takip edin ve eserleri yüksek kalitede görüntüleyin.

## Yapay zekâ aracıları için belgeler

Kodun yapısını anlamak için [AGENTS.md](../AGENTS.md) dosyasına bakın. Projeyi incelemeye [llms.txt](../public/llms.txt) dizini ve [project.md](../public/project.md) ürün kılavuzuyla başlayın. Vite → `/llms.txt` · `/project.md`

## ✨ Temel özellikler

- Birden fazla Booru sitesine bağlanın ve aralarında geçiş yapın.
- Birçok sitede aynı anda arama yapın. Yerel önbellek sayfalandırmayı korur.
- Vidstack oynatıcısında otomatik oynatmayı, tekrarı ve sessiz başlatmayı ayarlayın.
- Tema düzenleyicisinde renkleri, metin stillerini ve etkileşim simgelerini değiştirin.
- İsterseniz görselleri açın, yorumları okuyun ve profilleri uygulama içinde inceleyin.

## 🚧 Philomena API kısıtlamaları

Uygulama tamamen Philomena’nın herkese açık API’lerine bağlıdır. Yalnızca desteklenen özellikleri ekleyebilirim. API geliştikçe yeni özellikler eklemeye çalışacağım.

## 🔒 Önce gizlilik ve güvenlik

Aramalar doğrudan seçilen sitelere gönderilir. İstek adresleri arama terimlerinizi ve API anahtarlarınızı içerebilir. Görseller ve videolar harici sunuculardan gelebilir. Günlükleri veya ekran görüntülerini paylaşmadan önce kimlik bilgilerinizi gizleyin.

- Tarayıcı arama kayıtlarını ve tercihleri IndexedDB (JsStore) ve localStorage içinde saklar. Görsel önbelleğini (varsayılan olarak Service Worker) **Ayarlar → Uygulama ve depolama** bölümünden ayarlayın. Varsayılan sınırlar 150 görsel ve 32 MiB’dir. [Depolama ve gizlilik](../public/project.md#storage-and-privacy)
- **[Çevrimdışı arşiv · OPFS](../public/project.md#offline-library-opfs)** — Yerel favorilere eklerken özgün dosyaları kaydet · Çevrimdışı kaydet · Açıldığında kaydet (kalıcı depolama gerekir) · 100 MB / Uygulama sınırı yok.
- Anahtarlar tarayıcınızda saklanır ve güvenlikleri sizin sorumluluğunuzdadır. Tarayıcınızı ve cihazınızı koruyun. Anahtar içeren dışa aktarılmış verileri asla paylaşmayın.

## 🚀 Başlarken

1. Depoyu klonlayıp dizinine geçin.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Bağımlılıkları yükleyin.

```bash
yarn
```

3. Otomatik yenilemeli geliştirme sunucusunu başlatın.

```bash
yarn dev
```

4. Üretim için iyileştirilmiş sürümü `dist/` dizininde oluşturun.

```bash
yarn build
```

### 🌐 Yayımlama

`dist/` içeriğini HTTPS üzerinden sitenin kök dizininde yayımlayın. Etkinleşen `dist/sw.js` hizmet çalışanı uygulama rotalarını yönetir. Rotalar doğrudan açıldığında sunucunun `index.html` döndürmesini sağlayın. Derleme GitHub Pages için `404.html` içerir.

### Booru bağlama

**Ayarlar → Hesaplar** bölümüne güvendiğiniz bir Booru adresi girin. Anonim erişim için API anahtarını boş bırakın veya sitenin verdiği anahtarı girin. **Hesabı kaydet** seçeneğine tıklayın. Dili **Ayarlar → Uygulama ve depolama → Dil** bölümünden değiştirin.

## 🛠️ Teknolojiler

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (IndexedDB arayüzü)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Katkıda bulunun

Yapay zekâ ile üretilen görsellerin yerine özgün çizimlerinizi önerin.

## 🦄 Philomena ekibine

Bu projenin herhangi bir bölümünü kopyalayabilir, uyarlayabilir veya resmî Philomena sürümüne ekleyebilirsiniz. Adımı belirtmek isteğe bağlıdır ve beni çok mutlu eder!

---

Keyifli gezintiler! Hataları ve API’nin desteklediği özellik önerilerini GitHub üzerinden iletin. [Kayıt açın](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 İlk README dosyasını Google’ın yapay zekâ asistanı [Gemini](https://gemini.google.com), proje yapısına ve yazarın açıklamalarına dayanarak hazırladı. Düzeltme ve önerilerinizi bekliyoruz!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Bir tutam sevgiyle hazırlandı! 🍮

</div>
