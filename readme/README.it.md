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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · **🇮🇹 Italiano** · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

Benvenuti su **Philomena Multi-Booru**! Riunite Derpibooru e altri siti basati su Philomena in una galleria personalizzabile. Cercate su più booru, seguite i vostri artisti preferiti e ammirate opere di alta qualità senza passare da una scheda all’altra.

## Documentazione per gli agenti

Consultate [AGENTS.md](../AGENTS.md) per orientarvi nel codice. Per conoscere il progetto, iniziate dall’indice [llms.txt](../public/llms.txt) e dalla guida al prodotto [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Funzioni principali

- Collegate più booru e passate da uno all’altro.
- Cercate immagini su più siti. La cache locale mantiene la paginazione.
- Configurate riproduzione automatica, ripetizione e avvio senza audio nel lettore Vidstack.
- Personalizzate colori, stili del testo e simboli di interazione con l’editor dei temi.
- Potete aprire immagini, leggere commenti ed esplorare profili nell’app.

## 🚧 Limiti delle API Philomena

L'app dipende dalle API pubbliche di Philomena. Posso integrare solo le funzioni supportate e cercherò di aggiungerne di nuove con l'evoluzione delle API.

## 🔒 Privacy e sicurezza prima di tutto

Le ricerche arrivano direttamente ai booru selezionati. Gli URL delle richieste possono includere termini di ricerca e chiavi API. Immagini e video possono provenire da server esterni. Oscurate le credenziali prima di condividere registri o schermate.

- Il browser salva ricerche e preferenze in IndexedDB (JsStore) e localStorage. Regolate la cache delle immagini (Service Worker per impostazione predefinita) in **Impostazioni → App e archiviazione**. I limiti predefiniti sono 150 immagini e 32 MiB. [Archiviazione e privacy](../public/project.md#storage-and-privacy)
- **[Raccolta offline · OPFS](../public/project.md#offline-library-opfs)** — Salva gli originali quando li aggiungi ai preferiti locali · Salva offline · Salva gli originali all’apertura (richiede memoria persistente) · 100 MB / Nessun limite dell’app.
- Le chiavi sono nel browser e la loro sicurezza è tua responsabilità. Proteggi browser e dispositivo e non condividere mai esportazioni contenenti chiavi.

## 🚀 Primi passi

1. Clonate il repository ed entrate nella cartella.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Installate le dipendenze.

```bash
yarn
```

3. Avviate il server di sviluppo con ricaricamento automatico.

```bash
yarn dev
```

4. Generate la versione ottimizzata per la produzione in `dist/`.

```bash
yarn build
```

### 🌐 Distribuzione

Pubblicate il contenuto di `dist/` alla radice del sito tramite HTTPS. Una volta attivo, il service worker `dist/sw.js` gestisce i percorsi. Configurate il server per restituire `index.html` negli accessi diretti ai percorsi dell’app. La build include `404.html` per GitHub Pages.

### Collegare un booru

In **Impostazioni → Account** inserite l’URL di un booru affidabile. Lasciate vuota la chiave API per l’accesso anonimo oppure usate una chiave fornita dal sito. Selezionate **Salva account**. Cambiate lingua in **Impostazioni → App e archiviazione → Lingua**.

## 🛠️ Tecnologie

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (interfaccia per IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Come contribuire

Proponete illustrazioni originali per sostituire le immagini generate dall’IA.

## 🦄 Messaggio al team di Philomena

Potete copiare, adattare o integrare qualsiasi parte del progetto nella versione ufficiale di Philomena. La citazione è facoltativa e mi farebbe molto piacere!

---

Buona navigazione! Segnalate problemi o proponete funzioni compatibili con l’API su GitHub. [Apri una segnalazione](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 [Gemini](https://gemini.google.com), l’assistente IA di Google, ha scritto il README originale a partire dalla struttura del progetto e dalle descrizioni dell’autore. Correzioni e suggerimenti sono benvenuti!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

Fatto con un pizzico d’amore! 🍮

</div>
