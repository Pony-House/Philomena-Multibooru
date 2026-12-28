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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · **🇺🇦 Українська** · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

Вітаємо у **Philomena Multi-Booru**! Об’єднайте Derpibooru та інші сайти на базі Philomena в одній галереї, яку можна налаштувати. Шукайте на кількох бору, стежте за улюбленими митцями та переглядайте роботи у високій якості без постійного перемикання вкладок.

## Документація для агентів

Зорієнтуватися в коді допоможе [AGENTS.md](../AGENTS.md). Знайомство з проєктом почніть із покажчика [llms.txt](../public/llms.txt) та посібника [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ Основні можливості

- Підключайте кілька бору й перемикайтеся між ними.
- Шукайте зображення на різних сайтах. Локальний кеш зберігає поділ на сторінки.
- У програвачі Vidstack можна налаштувати автовідтворення, повтор і запуск без звуку.
- Змінюйте кольори, стилі тексту й значки дій у редакторі тем.
- За бажанням відкривайте зображення, читайте коментарі та переглядайте профілі в застосунку.

## 🚧 Обмеження API Philomena

Застосунок залежить від публічного API Philomena. Реалізувати можна лише підтримувані функції. З розвитком API я намагатимусь додавати нові можливості.

## 🔒 Конфіденційність і безпека передусім

Запити надходять безпосередньо на вибрані бору. Адреси запитів можуть містити пошукові фрази та ключі API. Зображення й відео можуть завантажуватися із зовнішніх серверів. Приховайте облікові дані, перш ніж ділитися журналами чи знімками екрана.

- Браузер зберігає записи пошуку й налаштування в IndexedDB (JsStore) та localStorage. Кеш зображень (типово Service Worker) налаштовується в розділі **Налаштування → Застосунок і сховище**. Типові обмеження — 150 зображень і 32 МіБ. [Зберігання даних і конфіденційність](../public/project.md#storage-and-privacy)
- **[Офлайн-бібліотека · OPFS](../public/project.md#offline-library-opfs)** — Зберігати оригінали під час додавання до локального обраного · Зберегти офлайн · Зберігати під час відкриття (потрібне постійне сховище) · 100 MB / Без ліміту застосунку.
- Ключі зберігаються у браузері. Ви відповідаєте за їхню безпеку. Захищайте пристрій і браузер та ніколи не діліться експортованими даними з ключами.

## 🚀 Початок роботи

1. Клонуйте репозиторій і перейдіть до його каталогу.

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

2. Установіть залежності.

```bash
yarn
```

3. Запустіть сервер розробки з автоматичним перезавантаженням.

```bash
yarn dev
```

4. Зберіть оптимізовану версію для публікації в `dist/`.

```bash
yarn build
```

### 🌐 Розгортання

Розмістіть вміст `dist/` у корені сайту з HTTPS. Після активації сервіс-воркер `dist/sw.js` обробляє маршрути застосунку. Налаштуйте сервер на видачу `index.html` під час прямого переходу за цими маршрутами. Збірка містить `404.html` для GitHub Pages.

### Підключення бору

У розділі **Налаштування → Облікові записи** введіть адресу надійного бору. Для анонімного доступу залиште поле ключа API порожнім або введіть ключ від сайту. Натисніть **Зберегти обліковий запис**. Мову можна змінити в розділі **Налаштування → Застосунок і сховище → Мова**.

## 🛠️ Технології

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (обгортка для IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### Як допомогти

Запропонуйте власні ілюстрації замість зображень, створених ШІ.

## 🦄 Команді Philomena

Можете копіювати, адаптувати й додавати будь-яку частину проєкту до офіційної версії Philomena. Зазначати авторство необов’язково, але мені буде дуже приємно!

---

Приємного перегляду! Повідомляйте про помилки й пропонуйте функції, які підтримує API, на GitHub. [Створити звернення](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 Початковий README написав ШІ-помічник Google [Gemini](https://gemini.google.com) на основі структури проєкту й описів автора. Вітаємо виправлення та пропозиції!

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

З краплинкою любові! 🍮

</div>
