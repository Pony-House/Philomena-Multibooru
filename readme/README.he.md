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

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · **🇮🇱 עברית** · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · [🇸🇦 العربية](README.ar.md) · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

<div dir="rtl" lang="he">

ברוכים הבאים אל **Philomena Multi-Booru**! רכזו את Derpibooru ואתרים אחרים המבוססים על Philomena בגלריה אחת הניתנת להתאמה אישית. חפשו בכמה אתרי בורו, עקבו אחר האמנים האהובים עליכם וצפו ביצירות באיכות גבוהה בלי לעבור בין לשוניות.

## תיעוד לסוכנים

להיכרות עם מבנה הקוד עיינו בקובץ [AGENTS.md](../AGENTS.md). כדי ללמוד על המיזם התחילו במפתח [llms.txt](../public/llms.txt) ובמדריך המוצר [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ תכונות עיקריות

- חברו כמה אתרי בורו ועברו ביניהם.
- חפשו תמונות בכמה אתרים בו־זמנית. המטמון המקומי שומר על חלוקת התוצאות לעמודים.
- בנגן Vidstack אפשר להגדיר ניגון אוטומטי, חזרה בלולאה והתחלה ללא קול.
- התאימו צבעים, סגנונות טקסט וסמלי פעולות בעורך ערכות הנושא.
- אפשר לפתוח תמונות, לקרוא תגובות ולעיין בפרופילים בתוך היישום.

## 🚧 מגבלות הממשק של Philomena

היישום תלוי בממשקים הציבוריים של Philomena. אפשר לממש רק תכונות נתמכות ואשתדל להוסיף תכונות חדשות עם התפתחות הממשקים.

## 🔒 פרטיות ואבטחה מעל הכול

בקשות החיפוש נשלחות ישירות לאתרים שנבחרו. הכתובות עשויות להכיל מילות חיפוש ומפתחות API. תמונות וסרטונים עשויים להגיע משרתים חיצוניים. הסתירו פרטי גישה לפני שיתוף יומנים או צילומי מסך.

- הדפדפן שומר רשומות חיפוש והעדפות באמצעות IndexedDB (JsStore) ו־localStorage. אפשר לכוון את מטמון התמונות (כברירת מחדל Service Worker) תחת **הגדרות → יישום ואחסון**. מגבלות ברירת המחדל הן 150 תמונות ו־32 MiB. [אחסון ופרטיות](../public/project.md#storage-and-privacy)
- **[ספרייה לא מקוונת · OPFS](../public/project.md#offline-library-opfs)** — שמירת קובצי המקור בעת הוספה למועדפים המקומיים · שמירה לא מקוונת · שמירה בפתיחה (נדרש אחסון מתמיד) · 100 MB / ללא מגבלה ביישום.
- המפתחות נשמרים בדפדפן ואבטחתם באחריותך. יש להגן על הדפדפן והמכשיר ולעולם לא לשתף נתונים מיוצאים שמכילים מפתחות.

## 🚀 תחילת העבודה

1. שכפלו את המאגר ועברו לתיקייה שלו.

<div dir="ltr">

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

</div>

2. התקינו את התלויות.

<div dir="ltr">

```bash
yarn
```

</div>

3. הפעילו את שרת הפיתוח עם טעינה חוזרת אוטומטית.

<div dir="ltr">

```bash
yarn dev
```

</div>

4. בנו גרסה מיטבית לפרסום בתיקייה `dist/`.

<div dir="ltr">

```bash
yarn build
```

</div>

### 🌐 פריסה

פרסמו את תוכן התיקייה `dist/` בשורש האתר באמצעות HTTPS. לאחר הפעלתו, עובד השירות `dist/sw.js` מטפל בנתיבי היישום. הגדירו את השרת להחזיר את `index.html` בכניסה ישירה לנתיבים אלו. תוצרי הבנייה כוללים את `404.html` עבור GitHub Pages.

### חיבור אתר בורו

הזינו כתובת של אתר מהימן תחת **הגדרות → חשבונות**. לגלישה אנונימית השאירו את שדה מפתח ה־API ריק או הזינו מפתח שהאתר הנפיק לשימוש בחשבון. בחרו **שמירת חשבון**. לשינוי השפה עברו אל **הגדרות → יישום ואחסון → שפה**.

## 🛠️ טכנולוגיות

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (ממשק עבור IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### איך אפשר לתרום

נשמח לאיורים מקוריים שיחליפו תמונות שנוצרו בבינה מלאכותית במיזם.

## 🦄 הודעה לצוות Philomena

אתם מוזמנים להעתיק, להתאים או לשלב כל חלק מהמיזם בגרסה הרשמית של Philomena. מתן קרדיט הוא לבחירתכם וישמח אותי מאוד!

---

גלישה נעימה! דווחו על תקלות או הציעו תכונות שנתמכות בממשק דרך GitHub. [פתיחת דיווח](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 את קובץ README המקורי כתב [Gemini](https://gemini.google.com), עוזר הבינה המלאכותית של Google, על סמך מבנה המיזם ותיאורי המחבר. נשמח לתיקונים ולהצעות!

</div>

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

נוצר עם קצת אהבה! 🍮

</div>
