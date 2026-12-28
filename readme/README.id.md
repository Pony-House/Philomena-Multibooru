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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · **🇮🇩 Bahasa Indonesia**

Selamat datang di **Philomena Multi-Booru**! Satukan Derpibooru dan situs berbasis Philomena lainnya dalam galeri yang bisa disesuaikan. Cari gambar di berbagai booru, ikuti seniman favorit, dan nikmati karya berkualitas tinggi tanpa berpindah tab.

## Dokumentasi untuk agen

Gunakan [AGENTS.md](../AGENTS.md) untuk memahami struktur kode. Mulailah mempelajari proyek dari indeks [llms.txt](../public/llms.txt) dan panduan produk [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Fitur utama

- Hubungkan beberapa booru dan beralih di antaranya.
- Cari gambar di beberapa situs sekaligus. Cache lokal mempertahankan pembagian halaman.
- Atur pemutaran otomatis, pengulangan, dan mode tanpa suara di pemutar Vidstack.
- Sesuaikan warna, gaya teks, dan simbol interaksi melalui editor tema.
- Jika diinginkan, buka gambar, baca komentar, dan jelajahi profil langsung di aplikasi.

## 🚧 Batasan API Philomena

Aplikasi ini sepenuhnya bergantung pada API publik Philomena. Saya hanya bisa menerapkan fitur yang didukung dan akan berusaha menambahkan fitur baru seiring perkembangan API.

## 🔒 Privasi dan keamanan diutamakan

Pencarian dikirim langsung ke booru yang dipilih. URL permintaan dapat memuat kata pencarian dan kunci API. Gambar dan video dapat berasal dari server eksternal. Sembunyikan kredensial sebelum membagikan log atau tangkapan layar.

- Peramban menyimpan catatan pencarian dan preferensi di IndexedDB (JsStore) dan localStorage. Atur cache gambar (secara bawaan menggunakan Service Worker) di **Pengaturan → Aplikasi dan penyimpanan**. Batas bawaan adalah 150 gambar dan 32 MiB. [Penyimpanan dan privasi](../public/project.md#storage-and-privacy)
- **[Koleksi luring · OPFS](../public/project.md#offline-library-opfs)** — Simpan berkas asli saat ditambahkan ke favorit lokal · Simpan luring · Simpan saat dibuka (perlu penyimpanan persisten) · 100 MB / Tanpa batas aplikasi.
- Kunci API tersimpan di peramban dan keamanannya menjadi tanggung jawab Anda. Lindungi peramban dan perangkat Anda. Jangan pernah membagikan data ekspor yang berisi kunci.

## 🚀 Memulai

1. Kloning repositori dan masuk ke direktorinya.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Instal dependensi.

```bash
yarn
```

3. Jalankan server pengembangan dengan pemuatan ulang otomatis.

```bash
yarn dev
```

4. Buat versi produksi yang dioptimalkan di `dist/`.

```bash
yarn build
```

### 🌐 Penerapan

Publikasikan isi `dist/` di direktori utama situs melalui HTTPS. Setelah aktif, service worker `dist/sw.js` menangani rute aplikasi. Atur server agar menyajikan `index.html` saat rute dibuka langsung. Hasil build menyertakan `404.html` untuk GitHub Pages.

### Menghubungkan booru

Di **Pengaturan → Akun**, masukkan URL booru tepercaya. Kosongkan kunci API untuk akses anonim atau masukkan kunci dari situs tersebut. Pilih **Simpan akun**. Ubah bahasa di **Pengaturan → Aplikasi dan penyimpanan → Bahasa**.

## 🛠️ Teknologi

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (pembungkus IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Cara berkontribusi

Sumbangkan ilustrasi orisinal untuk menggantikan gambar buatan AI.

## 🦄 Pesan untuk tim Philomena

Silakan salin, sesuaikan, atau sertakan bagian mana pun dari proyek ini dalam versi resmi Philomena. Pencantuman nama saya opsional dan akan membuat saya sangat senang!

---

Selamat menjelajah! Laporkan masalah atau usulkan fitur yang didukung API melalui GitHub. [Buka isu](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 [Gemini](https://gemini.google.com), asisten AI dari Google, menulis README asli berdasarkan struktur proyek dan deskripsi dari penulis. Kami menyambut koreksi dan saran!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Dibuat dengan sedikit cinta! 🍮

</div>
