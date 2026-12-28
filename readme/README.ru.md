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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · **🇷🇺 Русский** · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

Добро пожаловать в **Philomena Multi-Booru**! Объедините Derpibooru и другие сайты на базе Philomena в одной настраиваемой галерее. Ищите сразу на нескольких бору, следите за любимыми художниками и смотрите работы в высоком качестве без постоянного переключения вкладок.

## Документация для агентов

Разобраться в коде поможет [AGENTS.md](../AGENTS.md). Знакомство с проектом начните с указателя [llms.txt](../public/llms.txt) и руководства [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Основные возможности

- Подключайте несколько бору и переключайтесь между ними.
- Ищите изображения на разных сайтах. Локальный кеш сохраняет разбивку по страницам.
- В плеере Vidstack можно настроить автовоспроизведение, повтор и запуск без звука.
- Меняйте цвета, стили текста и значки действий в редакторе тем.
- При желании открывайте изображения, читайте комментарии и просматривайте профили прямо в приложении.

## 🚧 Ограничения API Philomena

Приложение зависит от публичного API Philomena. Можно реализовать только поддерживаемые функции. По мере развития API я постараюсь добавлять новые возможности.

## 🔒 Конфиденциальность и безопасность прежде всего

Запросы идут напрямую на выбранные бору. Адреса запросов могут содержать поисковые фразы и ключи API. Изображения и видео могут загружаться с внешних серверов. Скройте учётные данные перед отправкой журналов или снимков экрана.

- Браузер хранит историю поиска и настройки в IndexedDB (JsStore) и localStorage. Кеш изображений (по умолчанию Service Worker) настраивается в разделе **Настройки → Приложение и хранилище**. Стандартные ограничения — 150 изображений и 32 МиБ. [Хранение данных и конфиденциальность](../public/project.md#storage-and-privacy)
- **[Офлайн-библиотека · OPFS](../public/project.md#offline-library-opfs)** — Сохранять оригиналы при добавлении в локальное избранное · Сохранить офлайн · Сохранять при открытии (нужно постоянное хранилище) · 100 MB / Без лимита приложения.
- Ключи хранятся в браузере. Вы отвечаете за их безопасность. Защищайте устройство и браузер и никогда не делитесь экспортированными данными с ключами.

## 🚀 Начало работы

1. Клонируйте репозиторий и перейдите в его каталог.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Установите зависимости.

```bash
yarn
```

3. Запустите сервер разработки с автоматической перезагрузкой.

```bash
yarn dev
```

4. Соберите оптимизированную версию для публикации в `dist/`.

```bash
yarn build
```

### 🌐 Развёртывание

Разместите содержимое `dist/` в корне сайта с HTTPS. После активации сервис-воркер `dist/sw.js` обрабатывает маршруты приложения. Настройте сервер на выдачу `index.html` при прямом переходе по этим маршрутам. В сборку входит `404.html` для GitHub Pages.

### Подключение бору

В разделе **Настройки → Аккаунты** укажите адрес доверенного бору. Для анонимного доступа оставьте ключ API пустым или введите ключ, выданный сайтом. Нажмите **Сохранить аккаунт**. Язык можно изменить в разделе **Настройки → Приложение и хранилище → Язык**.

## 🛠️ Технологии

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (обёртка для IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Как помочь

Предложите собственные иллюстрации для замены изображений, созданных ИИ.

## 🦄 Команде Philomena

Можете копировать, адаптировать и включать любую часть проекта в официальную версию Philomena. Указывать авторство необязательно, но мне будет очень приятно!

---

Приятного просмотра! Сообщайте об ошибках и предлагайте функции, которые поддерживает API, на GitHub. [Создать обращение](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 Исходный README написал ИИ-помощник Google [Gemini](https://gemini.google.com) по структуре проекта и описаниям автора. Исправления и предложения приветствуются!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

С капелькой любви! 🍮

</div>
